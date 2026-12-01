/**
- Présence temps réel (Supabase Presence) — pas de faux "en ligne".
- Un utilisateur est online s’il est tracké sur le canal partagé.
 */
import { supabase } from "@/integrations/supabase/client";

const CHANNEL_NAME = "agro-presence";

type PresenceMeta = {
  user_id: string;
  online_at: string;
};

type Listener = (onlineIds: Set<string>) => void;

let channel: any = null;
let myUserId: string | null = null;
let listeners = new Set<Listener>();
/** Snapshot stable pour useSyncExternalStore (même référence tant que non modifié). */
let onlineSnapshot: Set<string> = new Set();
let visibilityBound = false;

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(onlineSnapshot);
    } catch {
      /* ignore */
    }
  });
}

function readOnlineIds(ch: any): Set<string> {
  const state = (ch.presenceState() ?? {}) as Record<string, PresenceMeta[]>;
  const ids = new Set<string>();
  for (const [key, metas] of Object.entries(state)) {
    if (metas && metas.length > 0) ids.add(key);
  }
  return ids;
}

function setOnlineSnapshot(next: Set<string>) {
  // Évite de notifier si les ids sont identiques
  if (next.size === onlineSnapshot.size) {
    let same = true;
    for (const id of next) {
      if (!onlineSnapshot.has(id)) {
        same = false;
        break;
      }
    }
    if (same) return;
  }
  onlineSnapshot = next;
  emit();
}

async function trackMe() {
  if (!channel || !myUserId) return;
  await channel.track({
    user_id: myUserId,
    online_at: new Date().toISOString(),
  } satisfies PresenceMeta);
}

async function untrackMe() {
  if (!channel) return;
  try {
    await channel.untrack();
  } catch {
    /* ignore */
  }
}

function onVisibility() {
  if (document.visibilityState === "hidden") {
    void untrackMe();
  } else {
    void trackMe();
  }
}

/** Démarre le tracking de présence pour l'utilisateur connecté (idempotent). */
export function startMyPresence(userId: string) {
  if (!userId) return;
  if (channel && myUserId === userId) {
    void trackMe();
    return;
  }
  stopMyPresence();
  myUserId = userId;

  const ch = supabase.channel(CHANNEL_NAME, {
    config: { presence: { key: userId } },
  });
  channel = ch;

  ch.on("presence", { event: "sync" }, () => {
    setOnlineSnapshot(readOnlineIds(ch));
  });
  ch.on("presence", { event: "join" }, () => {
    setOnlineSnapshot(readOnlineIds(ch));
  });
  ch.on("presence", { event: "leave" }, () => {
    setOnlineSnapshot(readOnlineIds(ch));
  });

  ch.subscribe(async (status: string) => {
    if (status !== "SUBSCRIBED") return;
    if (document.visibilityState !== "hidden") {
      await trackMe();
    }
  });

  if (!visibilityBound && typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility);
    visibilityBound = true;
  }
}

export function stopMyPresence() {
  if (visibilityBound && typeof document !== "undefined") {
    document.removeEventListener("visibilitychange", onVisibility);
    visibilityBound = false;
  }
  if (channel) {
    void supabase.removeChannel(channel);
    channel = null;
  }
  myUserId = null;
  setOnlineSnapshot(new Set());
}

/** Abonnement aux changements d'ids online. Retourne un unsubscribe. */
export function subscribePresence(listener: Listener): () => void {
  listeners.add(listener);
  listener(onlineSnapshot);
  return () => {
    listeners.delete(listener);
  };
}

export function getOnlineUserIds(): Set<string> {
  return onlineSnapshot;
}

export function isUserOnline(userId: string | null | undefined): boolean {
  return !!userId && onlineSnapshot.has(userId);
}