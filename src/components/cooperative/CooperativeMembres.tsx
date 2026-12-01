import { useState } from "react";
import { Users, Plus, Trash2 } from "lucide-react";
import { addMember, removeMember, type Cooperative, type CooperativeMember } from "@/lib/cooperative";

export function CooperativeMembres({
  coop,
  members,
  onChanged,
}: {
  coop: Cooperative;
  members: CooperativeMember[];
  onChanged: () => void;
}) {
  const [memberId, setMemberId] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!memberId.trim()) return;
    const ok = await addMember(coop.id, memberId.trim());
    if (ok) { setMemberId(""); onChanged(); }
  }

  async function handleRemove(mid: string) {
    const ok = await removeMember(coop.id, mid);
    if (ok) onChanged();
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
        <Users className="h-4 w-4 text-emerald-700" /> Membres producteurs ({members.length})
      </h2>

      <form onSubmit={handleAdd} className="mb-4 flex gap-2">
        <input type="text" value={memberId} onChange={(e) => setMemberId(e.target.value)} placeholder="ID du producteur (UUID)" className="agro-input flex-1 text-sm" />
        <button type="submit" className="flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
          <Plus className="h-3.5 w-3.5" /> Ajouter
        </button>
      </form>

      {members.length === 0 ? (
        <p className="text-xs text-slate-500">Aucun membre. Ajoutez des producteurs pour agréger vos volumes.</p>
      ) : (
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <div>
                <div className="text-xs font-semibold text-slate-800">Producteur {m.member_id.slice(0, 8)}…</div>
                <div className="text-[10px] text-slate-500">Membre depuis {new Date(m.date_adhesion).toLocaleDateString("fr-FR")}</div>
              </div>
              <button type="button" onClick={() => handleRemove(m.member_id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-red-500 hover:bg-red-50" aria-label="Retirer">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}