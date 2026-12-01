/**
 * Stockage IndexedDB générique (favoris, profil, files de sync).
 * Complète blob-store.ts (VERSION 2 de la DB agroconnect).
 */

const DB_NAME = "agroconnect";
const VERSION = 2;
const KV = "kv";
const QUEUE = "sync_queue";

type QueueItem = {
  id: string;
  kind: "favorite_add" | "favorite_remove" | "profile_patch";
  payload: Record<string, unknown>;
  createdAt: number;
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponible"));
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      if (!db.objectStoreNames.contains(QUEUE)) db.createObjectStore(QUEUE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB"));
  });
}

export async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(KV, "readwrite");
    tx.objectStore(KV).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDB();
  const value = await new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(KV, "readonly");
    const req = tx.objectStore(KV).get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return value;
}

export async function enqueueSync(item: Omit<QueueItem, "id" | "createdAt"> & { id?: string }): Promise<void> {
  const db = await openDB();
  const row: QueueItem = {
    id: item.id ?? `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: item.kind,
    payload: item.payload,
    createdAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(QUEUE, "readwrite");
    tx.objectStore(QUEUE).put(row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function listSyncQueue(): Promise<QueueItem[]> {
  const db = await openDB();
  const rows = await new Promise<QueueItem[]>((resolve, reject) => {
    const tx = db.transaction(QUEUE, "readonly");
    const req = tx.objectStore(QUEUE).getAll();
    req.onsuccess = () => resolve((req.result as QueueItem[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function removeSyncItem(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(QUEUE, "readwrite");
    tx.objectStore(QUEUE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

const FAV_KEY = "favoris";
const PROFILE_KEY = "profile_draft";

export async function cacheFavoris(ids: string[]): Promise<void> {
  await idbSet(FAV_KEY, ids);
}

export async function loadCachedFavoris(): Promise<string[]> {
  return (await idbGet<string[]>(FAV_KEY)) ?? [];
}

export async function cacheProfileDraft(profile: Record<string, unknown>): Promise<void> {
  await idbSet(PROFILE_KEY, profile);
}

export async function loadCachedProfileDraft<T extends Record<string, unknown>>(): Promise<T | null> {
  return idbGet<T>(PROFILE_KEY);
}
