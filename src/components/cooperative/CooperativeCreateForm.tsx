import { useState } from "react";
import { Plus } from "lucide-react";
import { errorToast } from "@/lib/feedback";
import { createCooperative } from "@/lib/cooperative";

export function CooperativeCreateForm({ onCreated }: { onCreated: () => void }) {
  const [nom, setNom] = useState("");
  const [region, setRegion] = useState("");
  const [ville, setVille] = useState("");
  const [zone, setZone] = useState("");

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (nom.trim().length < 2) return errorToast("Nom requis", "2 caractères minimum.");
    const created = await createCooperative({
      nom: nom.trim(),
      region: region || undefined,
      ville: ville || undefined,
      zone_geographique: zone || undefined,
    });
    if (created) { setNom(""); setRegion(""); setVille(""); setZone(""); onCreated(); }
  }

  return (
    <form onSubmit={handle} className="space-y-3">
      <div>
        <label className="agro-label">Nom de la coopérative / GIE</label>
        <input type="text" value={nom} onChange={(e) => setNom(e.target.value)} className="agro-input w-full" required minLength={2} placeholder="Ex: Coopérative de Ségou" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="agro-label">Région</label>
          <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} className="agro-input w-full" placeholder="Région" />
        </div>
        <div>
          <label className="agro-label">Ville</label>
          <input type="text" value={ville} onChange={(e) => setVille(e.target.value)} className="agro-input w-full" placeholder="Ville" />
        </div>
      </div>
      <div>
        <label className="agro-label">Zone géographique</label>
        <input type="text" value={zone} onChange={(e) => setZone(e.target.value)} className="agro-input w-full" placeholder="Zone d'action (optionnel)" />
      </div>
      <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800">
        <Plus className="h-4 w-4" /> Créer ma coopérative
      </button>
    </form>
  );
}