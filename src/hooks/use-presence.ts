"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  getOnlineUserIds,
  startMyPresence,
  stopMyPresence,
  subscribePresence,
} from "@/lib/presence";
import { supabase } from "@/integrations/supabase/client";
import { getDemoSession } from "@/lib/demo-auth";

function subscribe(onStoreChange: () => void) {
  return subscribePresence(() => onStoreChange());
}

function getSnapshot() {
  return getOnlineUserIds();
}

const EMPTY_ONLINE = new Set<string>();

function getServerSnapshot() {
  return EMPTY_ONLINE;
}

/** Set des userIds actuellement présents (Realtime Presence). */
export function useOnlineUserIds(): Set<string> {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useIsOnline(userId: string | null | undefined): boolean {
  const ids = useOnlineUserIds();
  return !!userId && ids.has(userId);
}

/**
 * Active la présence de l'utilisateur connecté (auth ou démo).
 * À monter une seule fois (ex. root layout).
 */
export function usePresenceHeartbeat() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setUserId(data.user?.id ?? getDemoSession()?.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? getDemoSession()?.id ?? null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      stopMyPresence();
      return;
    }
    startMyPresence(userId);
    return () => stopMyPresence();
  }, [userId]);
}
