import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BellOff, CheckCheck, MessageSquare, Tag, Megaphone, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  deleteNotification,
  fetchNotifications,
  markAllRead,
  markRead,
  type Notification,
} from "@/lib/notifications";
import { NotificationListSkeleton } from "@/components/Skeleton";
import { PageBackButton } from "@/components/PageBackButton";
import { resolvePostAuthTarget } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/notifications")({
  component: NotificationsPage,
  head: () => ({
    meta: [
      { title: "Notifications — Nièta Agro" },
      { name: "description", content: "Suivez vos messages, offres reçues et nouvelles annonces sur Nièta Agro." },
      { property: "og:title", content: "Notifications — Nièta Agro" },
      { property: "og:description", content: "Messages, offres et alertes de nouvelles publications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function iconFor(type: Notification["type"]) {
  if (type === "message") return MessageSquare;
  if (type === "offer") return Tag;
  return Megaphone;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

function NotificationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id ?? null;
      if (cancelled) return;
      setUserId(uid);
      if (!uid) {
        setLoading(false);
        return;
      }
      try {
        setItems(await fetchNotifications(uid));
      } catch {
        /* ignore */
      }
      if (!cancelled) setLoading(false);
      channel = supabase
        .channel(`notifs-page-${uid}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
          () => {
            fetchNotifications(uid)
              .then((rows) => !cancelled && setItems(rows))
              .catch(() => {});
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const unread = items.filter((n) => !n.lu).length;

  const openItem = async (n: Notification) => {
    if (!n.lu) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, lu: true } : x)));
      await markRead(n.id).catch(() => {});
    }
    if (!n.lien) return;
    const target = resolvePostAuthTarget(n.lien);
    void navigate({
      to: target.to as "/accueil",
      params: target.params as never,
      search: (target.search ?? {}) as never,
    });
  };

  const onMarkAll = async () => {
    if (!userId) return;
    setItems((prev) => prev.map((x) => ({ ...x, lu: true })));
    await markAllRead(userId).catch(() => {});
  };

  const onDelete = async (id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    await deleteNotification(id).catch(() => {});
  };

  return (
    <div className="w-full max-md:pb-4 md:pb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <PageBackButton label="← Retour" fallbackTo="/accueil" />
        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
          Notifications
        </span>
      </div>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Messages, offres et alertes de publications
          </p>
        </div>
        {unread > 0 ? (
          <button
            type="button"
            onClick={onMarkAll}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-100 px-3 text-xs font-bold text-emerald-800"
          >
            <CheckCheck className="h-4 w-4" /> Tout lire
          </button>
        ) : null}
      </div>

      {loading ? (
        <NotificationListSkeleton count={5} />
      ) : !userId ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-emerald-700">
            <BellOff className="h-7 w-7" />
          </div>
          <p className="mb-1 text-sm font-semibold text-slate-900">Connectez-vous</p>
          <p className="mb-4 max-w-xs text-xs text-slate-500">
            Vos notifications de messages et d&apos;offres apparaîtront ici.
          </p>
          <Link
            to="/auth"
            search={{ redirect: "/notifications" }}
            className="flex h-11 cursor-pointer items-center rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800"
          >
            Se connecter
          </Link>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-emerald-700">
            <BellOff className="h-7 w-7" />
          </div>
          <p className="mb-1 text-sm font-semibold text-slate-900">Vous êtes à jour !</p>
          <p className="max-w-xs text-xs text-slate-500">Aucune nouvelle notification pour le moment.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => {
            const Icon = iconFor(n.type);
            return (
              <li
                key={n.id}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border p-3 transition-colors",
                  n.lu
                    ? "border-slate-200/80 bg-white shadow-sm"
                    : "border-emerald-200 bg-emerald-50/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => openItem(n)}
                  className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left"
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      n.type === "offer"
                        ? "bg-orange-100 text-orange-800"
                        : "bg-emerald-100 text-emerald-800",
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-900">{n.titre}</div>
                    {n.corps ? <div className="line-clamp-2 text-xs text-slate-500">{n.corps}</div> : null}
                    <div className="mt-0.5 text-[10px] text-slate-400">{timeAgo(n.created_at)}</div>
                  </div>
                  {!n.lu ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-amber-500" /> : null}
                </button>
                <button
                  type="button"
                  aria-label="Supprimer la notification"
                  onClick={() => onDelete(n.id)}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
