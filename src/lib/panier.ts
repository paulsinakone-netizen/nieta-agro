import { useSyncExternalStore } from "react";

export type PanierItem = {
  id: string;
  titre: string;
  prix: number;
  photo?: string | null;
  vendeur?: string;
  vendeurId?: string | null;
  region?: string;
  ville?: string;
  quantite?: string;
};

type PanierState = {
  items: PanierItem[];
};

const STORAGE_KEY = "agroconnect.panier.v1";

function load(): PanierItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is PanierItem =>
        !!x &&
        typeof x === "object" &&
        typeof (x as PanierItem).id === "string" &&
        typeof (x as PanierItem).titre === "string" &&
        typeof (x as PanierItem).prix === "number",
    );
  } catch {
    return [];
  }
}

function persist(items: PanierItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore quota */
  }
}

let items: PanierItem[] = [];
let hydrated = false;
/** Snapshot immuable — nouvelle référence à chaque mutation (useSyncExternalStore). */
let snapshot: PanierState = { items: [] };

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function commit(next: PanierItem[]) {
  items = next;
  snapshot = { items: next };
  persist(next);
  emit();
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  const loaded = load();
  items = loaded;
  snapshot = { items: loaded };
  hydrated = true;
}

export const panierStore = {
  getSnapshot(): PanierState {
    ensureHydrated();
    return snapshot;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  ajouter(item: PanierItem): boolean {
    ensureHydrated();
    if (items.some((x) => x.id === item.id)) return false;
    commit([...items, item]);
    return true;
  },
  retirer(id: string) {
    ensureHydrated();
    commit(items.filter((x) => x.id !== id));
  },
  vider() {
    ensureHydrated();
    commit([]);
  },
};

const SERVER_SNAPSHOT: PanierState = { items: [] };

export function usePanier() {
  return useSyncExternalStore(
    panierStore.subscribe,
    panierStore.getSnapshot,
    () => SERVER_SNAPSHOT,
  );
}

export function usePanierCount() {
  const { items: list } = usePanier();
  return list.length;
}
