// Notifications utilisateur (table `notifications` Supabase).
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type NotifType = "message" | "offer" | "annonce" | "nouvelle_annonce" | "system";

export type Notification = {
  id: string;
  user_id: string;
  type: NotifType;
  titre: string;
  corps: string | null;
  lien: string | null;
  annonce_id: string | null;
  sender_id: string | null;
  lu: boolean;
  created_at: string;
};

export type NotifPrefs = {
  notif_messages: boolean;
  notif_annonces: boolean;
  notif_offers: boolean;
};


export async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? []) as Notification[];
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("lu", false);
  return count ?? 0;
}

export async function markAllRead(userId: string) {
  await supabase.from("notifications").update({ lu: true }).eq("user_id", userId).eq("lu", false);
}

export async function markRead(id: string) {
  await supabase.from("notifications").update({ lu: true }).eq("id", id);
}

export async function deleteNotification(id: string) {
  await supabase.from("notifications").delete().eq("id", id);
}

const PREFS_DEFAULT: NotifPrefs = { notif_messages: true, notif_annonces: true, notif_offers: true };

function prefsKey(userId: string) {
  return `agro:notif-prefs:${userId}`;
}

/** Cache local (fallback si la base est indisponible) — n'écrase jamais un choix utilisateur. */
export function readLocalNotifPrefs(userId: string): Partial<NotifPrefs> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(prefsKey(userId)) ?? "{}") as Partial<NotifPrefs>;
  } catch {
    return {};
  }
}

function writeLocalNotifPrefs(userId: string, prefs: NotifPrefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(prefsKey(userId), JSON.stringify(prefs));
  } catch {
    /* quota / mode privé */
  }
}

export async function fetchNotifPrefs(userId: string): Promise<NotifPrefs> {
  const local = readLocalNotifPrefs(userId);
  const { data, error } = await supabase
    .from("profiles")
    .select("notif_messages, notif_annonces, notif_offers")
    .eq("id", userId)
    .maybeSingle();

  // Base indisponible : on conserve strictement le dernier état connu localement.
  if (error || !data) return { ...PREFS_DEFAULT, ...local };

  const prefs: NotifPrefs = {
    notif_messages: data.notif_messages ?? local.notif_messages ?? true,
    notif_annonces: data.notif_annonces ?? local.notif_annonces ?? true,
    notif_offers: data.notif_offers ?? local.notif_offers ?? true,
  };
  writeLocalNotifPrefs(userId, prefs);
  return prefs;
}


export async function updateNotifPrefs(userId: string, patch: Partial<NotifPrefs>) {
  const merged: NotifPrefs = { ...PREFS_DEFAULT, ...readLocalNotifPrefs(userId), ...patch };
  // État conservé immédiatement, même hors ligne.
  writeLocalNotifPrefs(userId, merged);
  const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
  if (error) throw error;
}


/** Compteur temps réel de notifications non lues (0 si non connecté). */
export function useUnreadNotifications(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      const userId = data.user?.id;
      if (!userId || cancelled) return;
      const refresh = () => {
        countUnreadNotifications(userId)
          .then((c) => !cancelled && setN(c))
          .catch(() => {});
      };
      refresh();
      channel = supabase
        .channel(`notifs-${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          () => refresh(),
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);
  return n;
}
