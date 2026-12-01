import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  ArrowLeft,
  MessageSquare,
  Send,
  Mic,
  Play,
  Pause,
  Check,
  CheckCheck,
  MoreVertical,
  Ban,
  Flag,
  Tag,
  Clock,
  AlertCircle,
  Loader2,
  Trash2,
  Search,
  ImagePlus,
  ExternalLink,
  X,
  Package,
  Phone,
} from "lucide-react";
import { haptic } from "@/lib/haptics";
import { openTelDialer } from "@/lib/phone";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatFCFA, type Annonce } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  blockUser,
  deleteConversation,
  deleteMessage,
  fetchThreadMessages,
  isBlocked,
  makeOptimisticMessage,
  markThreadRead,
  reportUser,
  resolveProfilePhotoUrl,
  sendMessage,
  signedUrl,
  unblockUser,
  uploadAudioMessage,
  type DbMessage,
  type MessageType,
  type UiMessage,
} from "@/lib/messaging";
import {
  enqueueMessage,
  stashAudioBlob,
  syncMessageQueue,
  type MessageSyncedDetail,
} from "@/lib/message-queue";
import { EmptyState } from "@/components/EmptyState";
import { PageBackButton } from "@/components/PageBackButton";
import { ConversationRowSkeleton } from "@/components/Skeleton";
import { useConversationsQuery } from "@/hooks/use-conversations-query";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { AppModal, ConfirmModal } from "@/components/AppModal";
import {
  getDemoMessages,
  getDemoMeta,
  isDemoOtherId,
  withDemoFallback,
} from "@/lib/messages-demo";
import { getDemoSession, DEMO_USER_ID } from "@/lib/demo-auth";
import { useOnlineUserIds, useIsOnline } from "@/hooks/use-presence";
import {
  encodeAudioContenu,
  formatAudioClock,
  formatAudioPreview,
  parseAudioDurationSec,
} from "@/lib/audio-message";
import { isSafeAppReturnPath, parseReturnTarget } from "@/lib/safe-return";
import { MessagingLayout } from "@/components/messaging/MessagingLayout";

/** Tests locaux : ne bloque pas l'envoi à soi-même. */
const ALLOW_SELF_MESSAGE = import.meta.env.DEV;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Vrai uniquement pour un UUID valide (évite les erreurs Postgres "invalid input syntax for type uuid"). */
function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

const searchSchema = z.object({
  thread: z.string().optional(), // format "<annonceId|none>:<otherUserId>"
  conversationId: z.string().optional(), // alias de `thread`
  annonceId: z.string().optional(),
  to: z.string().optional(),
  /** Page d’origine (ex. /annonce/:id) — retour contextuel depuis le fil. */
  from: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/messages")({
  component: MessagesPage,
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Messages — Nièta Agro" }] }),
});

function useMyId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      const uid = data.user?.id ?? getDemoSession()?.id ?? null;
      setId(uid);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return id;
}

function MessagesPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const myId = useMyId();

  const threadKey = search.thread ?? search.conversationId;
  /** Conversation active locale (fallback avant sync URL) — ex. conversations[0]. */
  const [activeChat, setActiveChat] = useState<string | undefined>(undefined);

  // Auto-création d'un fil depuis une annonce (résolution directe en base)
  useEffect(() => {
    if (!search.annonceId || threadKey || !myId) return;
    if (!isUuid(search.annonceId)) {
      navigate({ to: "/messages", search: {}, replace: true });
      return;
    }
    let cancelled = false;
    supabase
      .from("annonces")
      .select("vendeur_id")
      .eq("id", search.annonceId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const other = data?.vendeur_id;
        if (isUuid(other) && (other !== myId || ALLOW_SELF_MESSAGE)) {
          navigate({
            to: "/messages",
            search: {
              thread: `${search.annonceId}:${other}`,
              ...(isSafeAppReturnPath(search.from) ? { from: search.from } : {}),
            },
            replace: true,
          });
        } else {
          toast.error(
            other === myId && !ALLOW_SELF_MESSAGE
              ? "Vous ne pouvez pas vous envoyer de message."
              : "Vendeur introuvable pour cette annonce.",
          );
          navigate({ to: "/messages", search: {}, replace: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [search.annonceId, search.from, threadKey, myId, navigate]);

  // Synchronise l'URL ↔ fil actif sans forcer l'ouverture auto (évite de bloquer le retour liste sur mobile).
  useEffect(() => {
    if (!myId || search.annonceId) return;
    if (threadKey) {
      setActiveChat(threadKey);
      return;
    }
    setActiveChat(undefined);
  }, [myId, threadKey, search.annonceId]);

  const handleBackToList = useCallback(() => {
    setActiveChat(undefined);
    navigate({ to: "/messages", search: {}, replace: true });
  }, [navigate]);

  const handleChatBack = useCallback(() => {
    if (isSafeAppReturnPath(search.from)) {
      const target = parseReturnTarget(search.from);
      if (target.params) {
        void navigate({
          to: "/annonce/$id",
          params: target.params as { id: string },
          search: {},
          replace: true,
        });
      } else {
        void navigate({
          to: target.to as "/accueil",
          search: {},
          replace: true,
        });
      }
      return;
    }
    handleBackToList();
  }, [search.from, navigate, handleBackToList]);

  const effectiveThreadKey = threadKey ?? activeChat;
  const parsed = effectiveThreadKey ? effectiveThreadKey.split(":") : null;
  const parsedOther = parsed?.[1] ?? null;
  const validThread = isUuid(parsedOther);
  const isDemoThread = isDemoOtherId(parsedOther);

  // Fil corrompu (identifiant non-UUID) : on le résout depuis l'annonce, sinon retour à la liste.
  useEffect(() => {
    if (!effectiveThreadKey || validThread || isDemoThread) return;
    const annPart = effectiveThreadKey.split(":")[0];
    if (annPart && annPart !== "none" && isUuid(annPart)) {
      navigate({
        to: "/messages",
        search: {
          annonceId: annPart,
          ...(isSafeAppReturnPath(search.from) ? { from: search.from } : {}),
        },
        replace: true,
      });
    } else {
      setActiveChat(undefined);
      navigate({ to: "/messages", search: {}, replace: true });
    }
  }, [effectiveThreadKey, validThread, isDemoThread, navigate, search.from]);

  // Bloquer les fils avec soi-même (sauf tests locaux / threads démo).
  useEffect(() => {
    if (!effectiveThreadKey || !validThread || !myId || !parsedOther) return;
    if (parsedOther === myId && !ALLOW_SELF_MESSAGE) {
      toast.error("Vous ne pouvez pas vous envoyer de message.");
      setActiveChat(undefined);
      navigate({ to: "/messages", search: {}, replace: true });
    }
  }, [effectiveThreadKey, validThread, myId, parsedOther, navigate]);

  const canOpenThread =
    !!effectiveThreadKey &&
    (validThread || isDemoThread) &&
    !!myId &&
    !!parsedOther &&
    (parsedOther !== myId || ALLOW_SELF_MESSAGE || isDemoThread);

  const activeThread = canOpenThread
    ? {
        otherId: parsedOther!,
        annonceId: (() => {
          const annPart = parsed![0];
          return annPart === "none" || !isUuid(annPart) ? null : annPart;
        })(),
      }
    : null;

  return (
    <MessagingLayout>
      <section className="relative mx-auto flex h-full min-h-0 w-full max-w-[1400px] flex-col bg-transparent max-md:overflow-hidden max-md:px-4 max-md:pb-0 max-md:pt-[var(--mobile-header-h)] md:h-full md:overflow-hidden md:px-6 md:pb-6 md:pt-16">
      <div className="mb-3 flex w-full shrink-0 items-center justify-between gap-3 max-md:px-0 md:mb-2">
        <PageBackButton label="← Retour" fallbackTo="/accueil" />
        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
          Messagerie
        </span>
      </div>

      <div
        className={cn(
          "grid w-full min-h-0 flex-1 grid-cols-1",
          "max-md:overflow-hidden max-md:rounded-2xl max-md:border max-md:border-slate-200/80 max-md:bg-white max-md:shadow-sm",
          "md:flex md:min-h-0 md:flex-1 md:flex-row md:overflow-hidden md:rounded-2xl md:border md:border-gray-200 md:bg-white md:shadow-sm",
        )}
      >
        <ConversationList
          myId={myId}
          activeKey={activeThread ? effectiveThreadKey : undefined}
          className={cn(
            "flex h-full min-h-0 w-full flex-col",
            "max-md:self-stretch max-md:border-r max-md:border-emerald-900/10 max-md:bg-gradient-to-b max-md:from-white max-md:to-emerald-50/20",
            "md:h-full md:w-96 md:max-w-none md:flex-shrink-0 md:overflow-hidden md:border-r md:border-gray-200 md:bg-transparent md:p-6",
            activeThread && "hidden md:flex",
          )}
        />

        <section
          className={cn(
            "flex h-full min-h-0 min-w-0 flex-col",
            "max-md:bg-gradient-to-br max-md:from-white max-md:via-white max-md:to-emerald-50/30",
            "md:flex md:h-full md:min-w-0 md:flex-1 md:flex-col md:bg-white md:p-6",
            !activeThread && "hidden md:flex",
          )}
        >
          {activeThread && myId ? (
            <ChatView
              myId={myId}
              otherId={activeThread.otherId}
              annonceId={activeThread.annonceId}
              onBackToList={handleChatBack}
            />
          ) : (
            <EmptyChatPane />
          )}
        </section>
      </div>
    </section>
    </MessagingLayout>
  );
}

function EmptyChatPane() {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 ring-1 ring-emerald-500/15">
        <MessageSquare className="h-7 w-7 text-emerald-700" />
      </div>
      <div>
        <p className="text-base font-bold tracking-tight text-slate-900">Vos messages</p>
        <p className="mt-1 max-w-xs text-sm font-medium text-slate-500">
          Sélectionnez une discussion pour échanger avec un acheteur ou un vendeur.
        </p>
      </div>
    </div>
  );
}

/** Avatar contact : photo profil si dispo, sinon initiales sur fond vert. */
function ContactAvatar({
  name,
  photoUrl,
  sizeClass = "h-11 w-11 text-sm",
  className,
  online,
}: {
  name: string;
  photoUrl?: string | null;
  sizeClass?: string;
  className?: string;
  /** Présence Realtime réelle — pastille verte uniquement si true. */
  online?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const initials = name
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const showImg = Boolean(photoUrl) && !failed;

  return (
    <div className={cn("relative shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full bg-emerald-700 font-bold text-white ring-1 ring-emerald-900/10",
          sizeClass,
        )}
      >
        {showImg ? (
          <img
            src={photoUrl!}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
        ) : (
          <span>{initials || "?"}</span>
        )}
      </div>
      {online ? (
        <span
          className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
          title="En ligne"
          aria-label="En ligne"
        />
      ) : null}
    </div>
  );
}

function ConversationList({
  myId,
  activeKey,
  className,
}: {
  myId: string | null;
  activeKey?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isPending, fetchStatus } = useConversationsQuery(myId);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"tous" | "achats" | "ventes">("tous");
  const onlineIds = useOnlineUserIds();

  const convs = useMemo(
    () => withDemoFallback(data ?? [], myId ?? "demo"),
    [data, myId],
  );

  useEffect(() => {
    if (!myId) return;
    const ch = supabase
      .channel(`msgs-list-${myId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(myId) });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [myId, queryClient]);

  const filtered = useMemo(() => {
    let list = convs;
    if (tab === "achats" && myId) {
      list = list.filter(
        (c) => !!c.annonceId && !!c.annonceVendeurId && c.annonceVendeurId !== myId,
      );
    } else if (tab === "ventes" && myId) {
      list = list.filter((c) => !!c.annonceId && c.annonceVendeurId === myId);
    }
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.otherName.toLowerCase().includes(q) ||
        (c.annonceTitre ?? "").toLowerCase().includes(q) ||
        (c.annonceQuantite ?? "").toLowerCase().includes(q) ||
        c.lastMessage.contenu.toLowerCase().includes(q),
    );
  }, [convs, query, tab, myId]);

  /** Évite le skeleton infini quand la query est désactivée (mode démo / pas d'UUID). */
  const showListSkeleton = data === undefined && isPending && fetchStatus === "fetching";

  const tabs = [
    { id: "tous" as const, label: "Tous" },
    { id: "achats" as const, label: "Achats" },
    { id: "ventes" as const, label: "Ventes" },
  ];

  return (
    <aside className={cn("flex h-full min-h-0 flex-col self-stretch max-md:bg-white", className)}>
      <div className="shrink-0 border-b border-emerald-900/10 bg-gradient-to-r from-white via-white to-amber-50/40 p-4 md:border-gray-100 md:bg-none md:bg-transparent md:p-0 md:pb-3">
        <h1 className="text-lg font-extrabold tracking-tight text-slate-900">Messages</h1>
        <label className="relative mt-3 block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700/70" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une discussion…"
            className="h-10 w-full rounded-xl border border-emerald-900/10 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 shadow-sm shadow-emerald-950/5 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Filtrer les discussions">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center rounded-full px-3.5 text-xs font-bold tracking-tight transition-colors",
                  active
                    ? "bg-emerald-700 text-white shadow-sm shadow-emerald-900/20"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto md:bg-transparent">
        {showListSkeleton ? (
          <div className="space-y-2 p-3 md:p-0 md:pt-1">
            {[1, 2, 3].map((i) => (
              <ConversationRowSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4 md:px-0">
            {convs.length === 0 ? (
              <EmptyState
                variant="messages"
                title="Aucun message pour le moment"
                description="Contactez un vendeur depuis une annonce pour démarrer une discussion."
                action={
                  <Link
                    to="/explorer"
                    className="inline-flex h-11 w-full items-center justify-center rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-md shadow-emerald-900/20 ring-1 ring-emerald-900/10 transition-colors hover:bg-emerald-800"
                  >
                    Explorer le marché
                  </Link>
                }
              />
            ) : (
              <p className="py-8 text-center text-sm text-gray-500">
                {query
                  ? `Aucun résultat pour « ${query} ».`
                  : tab === "achats"
                    ? "Aucune discussion d'achat."
                    : tab === "ventes"
                      ? "Aucune discussion de vente."
                      : "Aucune discussion."}
              </p>
            )}
          </div>
        ) : (
          <ul className="space-y-2 bg-slate-50/80 p-3 md:space-y-0.5 md:bg-transparent md:p-0 md:pt-1">
            {filtered.map((c) => {
              const isAudio = c.lastMessage.type === "audio";
              const isMine = !!myId && c.lastMessage.sender_id === myId;
              const preview = isAudio
                ? formatAudioPreview(c.lastMessage.contenu)
                : isImageMessage(c.lastMessage.contenu)
                  ? "Photo"
                  : c.lastMessage.contenu;
              const active = activeKey === c.key;
              const online = onlineIds.has(c.otherUserId);
              const productLabel = [c.annonceTitre, c.annonceQuantite]
                .map((s) => s?.trim())
                .filter(Boolean)
                .join(" - ");
              return (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() => navigate({ to: "/messages", search: { thread: c.key } })}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 text-left transition-colors duration-200",
                      "max-md:rounded-2xl max-md:border max-md:px-3 max-md:py-3 max-md:shadow-sm max-md:shadow-emerald-950/5",
                      "md:rounded-xl md:border-0 md:bg-transparent md:p-3 md:shadow-none md:ring-0 md:hover:bg-gray-100",
                      active
                        ? "max-md:border-emerald-600/30 max-md:bg-emerald-50/90 max-md:ring-1 max-md:ring-emerald-600/15 md:bg-gray-100"
                        : "max-md:border-emerald-900/8 max-md:bg-white max-md:hover:border-emerald-900/12 max-md:hover:bg-amber-50/40",
                    )}
                  >
                    <ContactAvatar
                      name={c.otherName}
                      photoUrl={c.otherPhotoUrl}
                      online={online}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-sm",
                            c.unread > 0 ? "font-extrabold text-slate-900" : "font-semibold text-slate-800",
                          )}
                        >
                          {c.otherName}
                        </span>
                        <span className="shrink-0 text-[10px] tabular-nums text-slate-500">
                          {new Date(c.lastMessage.created_at).toLocaleTimeString("fr-FR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      {productLabel ? (
                        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] font-semibold text-emerald-800/80">
                          <Package className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden />
                          <span className="truncate">{productLabel}</span>
                        </p>
                      ) : null}

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "flex min-w-0 items-center gap-1 truncate text-xs",
                            c.unread > 0 ? "font-medium text-slate-700" : "text-slate-500",
                          )}
                        >
                          {isMine && (
                            <span className="shrink-0" aria-hidden>
                              {c.lastMessage.lu ? (
                                <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Check className="h-3.5 w-3.5 text-slate-400" />
                              )}
                            </span>
                          )}
                          {isAudio ? (
                            <>
                              <Mic className="h-3 w-3 shrink-0 text-emerald-700" aria-hidden />
                              <span className="truncate">{preview}</span>
                            </>
                          ) : (
                            <span className="truncate">{preview}</span>
                          )}
                        </p>
                        {c.unread > 0 ? (
                          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                            {c.unread > 9 ? "9+" : c.unread}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {c.annoncePhoto ? (
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                        <img src={c.annoncePhoto} alt="" className="h-full w-full object-cover" />
                      </div>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}

function ChatView({
  myId,
  otherId,
  annonceId,
  onBackToList,
}: {
  myId: string;
  otherId: string;
  annonceId: string | null;
  onBackToList: () => void;
}) {
  const navigate = useNavigate();
  const chatSearch = Route.useSearch();
  const returnToOrigin = isSafeAppReturnPath(chatSearch.from);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(true);
  const [text, setText] = useState("");
  const [annonce, setAnnonce] = useState<Annonce | null>(null);
  const [annoncePhoto, setAnnoncePhoto] = useState<string | null>(null);
  const [otherName, setOtherName] = useState("Membre Nièta Agro");
  const [otherPhotoUrl, setOtherPhotoUrl] = useState<string | null>(null);
  const [otherPhone, setOtherPhone] = useState<string | null>(null);
  const [showOffer, setShowOffer] = useState(false);
  const [offerValue, setOfferValue] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const otherOnline = useIsOnline(otherId);
  const [otherTyping, setOtherTyping] = useState(false);
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [confirmKind, setConfirmKind] = useState<null | "block" | "unblock" | "deleteConv" | "deleteMsg">(null);
  const [pendingDeleteMsgId, setPendingDeleteMsgId] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMotif, setReportMotif] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // Auto-extension du champ de saisie (max ~4 lignes).
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 104)}px`;
  }, [text]);

  // Chargement initial
  useEffect(() => {
    let alive = true;
    setLoadingThread(true);
    setOtherPhotoUrl(null);
    setOtherPhone(null);

    if (isDemoOtherId(otherId)) {
      const meta = getDemoMeta(otherId);
      setMessages(getDemoMessages(otherId, myId));
      setOtherName(meta?.otherName ?? "Contact démo");
      setOtherPhotoUrl(null);
      setOtherPhone(null);
      if (meta?.annonce) {
        setAnnonce({
          id: meta.annonce.id,
          titre: meta.annonce.titre,
          prix: meta.annonce.prix,
          photo: meta.annonce.photo ?? undefined,
          ville: meta.annonce.ville,
          quantite: meta.annonce.quantite,
        } as unknown as Annonce);
        setAnnoncePhoto(meta.annonce.photo);
      } else {
        setAnnonce(null);
        setAnnoncePhoto(null);
      }
      setBlocked(false);
      setLoadingThread(false);
      return () => {
        alive = false;
      };
    }

    fetchThreadMessages(myId, otherId, annonceId)
      .then((rows) => {
        if (alive) setMessages(rows.map((r) => ({ ...r, _status: "sent" as const })));
      })
      .catch(console.error)
      .finally(() => {
        if (alive) setLoadingThread(false);
      });
    markThreadRead(myId, otherId, annonceId).catch(() => undefined);
    isBlocked(myId, otherId).then((b) => alive && setBlocked(b)).catch(() => undefined);
    supabase
      .from("profiles")
      .select("prenom, nom, photo_url, telephone")
      .eq("id", otherId)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!alive) return;
        const full = [data?.prenom, data?.nom].filter(Boolean).join(" ").trim();
        setOtherName(full || "Membre Nièta Agro");
        setOtherPhotoUrl(await resolveProfilePhotoUrl(data?.photo_url));
        const tel = (data?.telephone ?? "").trim();
        setOtherPhone(tel || null);
      });
    if (annonceId) {
      supabase
        .from("annonces")
        .select("id, titre, prix, photos, ville, quantite")
        .eq("id", annonceId)
        .maybeSingle()
        .then(async ({ data }) => {
          if (!alive || !data) return;
          setAnnonce({
            id: data.id,
            titre: data.titre,
            prix: Number(data.prix) || 0,
            photo: data.photos?.[0],
            ville: data.ville,
            quantite: data.quantite ?? "",
          } as unknown as Annonce);
          const p = data.photos?.[0];
          if (p) {
            if (p.startsWith("http")) setAnnoncePhoto(p);
            else setAnnoncePhoto(await signedUrl(p));
          }
        });
    }
    return () => {
      alive = false;
    };
  }, [myId, otherId, annonceId]);

  // Realtime messages
  useEffect(() => {
    if (isDemoOtherId(otherId)) return;
    const ch = supabase
      .channel(`chat-${myId}-${otherId}-${annonceId ?? "none"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        (payload) => {
          const row = (payload.new || payload.old) as DbMessage | undefined;
          if (!row) return;
          const match =
            ((row.sender_id === myId && row.recipient_id === otherId) ||
              (row.sender_id === otherId && row.recipient_id === myId)) &&
            (annonceId ? row.annonce_id === annonceId : !row.annonce_id);
          if (!match) return;
          if (payload.eventType === "INSERT") {
            setMessages((prev) => {
              if (prev.some((m) => m.id === row.id)) return prev;
              // Remplace un optimiste identique (même contenu + type + sender).
              const optimisticIdx = prev.findIndex(
                (m) =>
                  m._status === "pending" &&
                  m.sender_id === row.sender_id &&
                  m.type === row.type &&
                  m.contenu === row.contenu,
              );
              if (optimisticIdx >= 0) {
                const next = [...prev];
                next[optimisticIdx] = { ...row, _status: "sent" };
                return next;
              }
              return [...prev, { ...row, _status: "sent" }];
            });
            if (row.recipient_id === myId) {
              markThreadRead(myId, otherId, annonceId).catch(() => undefined);
            }
          } else if (payload.eventType === "UPDATE") {
            setMessages((prev) => prev.map((m) => (m.id === row.id ? { ...row, _status: "sent" } : m)));
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [myId, otherId, annonceId]);

  // Typing (canal pair stable) — online vient de la présence globale Realtime
  useEffect(() => {
    if (isDemoOtherId(otherId)) {
      typingChannelRef.current = null;
      return;
    }
    const pairKey = [myId, otherId].sort().join("-");
    const ch = supabase.channel(`typing-chat-${pairKey}`, {
      config: { presence: { key: myId } },
    });
    typingChannelRef.current = ch;
    const sync = () => {
      const state = ch.presenceState() as Record<string, Array<{ typing?: boolean }>>;
      const peers = state[otherId] ?? [];
      setOtherTyping(peers.some((p) => p.typing));
    };
    ch.on("presence", { event: "sync" }, sync)
      .on("presence", { event: "join" }, sync)
      .on("presence", { event: "leave" }, sync)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void ch.track({ typing: false });
        }
      });
    return () => {
      typingChannelRef.current = null;
      setOtherTyping(false);
      supabase.removeChannel(ch);
    };
  }, [myId, otherId]);

  // Remplacement des messages syncés depuis la file hors-ligne
  useEffect(() => {
    const onSynced = (ev: Event) => {
      const detail = (ev as CustomEvent<MessageSyncedDetail>).detail;
      if (!detail) return;
      const row = detail.message;
      const match =
        ((row.sender_id === myId && row.recipient_id === otherId) ||
          (row.sender_id === otherId && row.recipient_id === myId)) &&
        (annonceId ? row.annonce_id === annonceId : !row.annonce_id);
      if (!match) return;
      setMessages((prev) => {
        const withoutLocal = prev.filter((m) => m._localId !== detail.localId && m.id !== detail.localId);
        if (withoutLocal.some((m) => m.id === row.id)) return withoutLocal;
        return [...withoutLocal, { ...row, _status: "sent" }];
      });
    };
    window.addEventListener("agro:message-synced", onSynced);
    return () => window.removeEventListener("agro:message-synced", onSynced);
  }, [myId, otherId, annonceId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, otherTyping]);

  const broadcastTyping = (typing: boolean) => {
    const ch = typingChannelRef.current;
    if (!ch) return;
    void ch.track({ online_at: new Date().toISOString(), typing });
  };

  const onTextChange = (value: string) => {
    setText(value);
    broadcastTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => broadcastTyping(false), 1200);
  };

  const pushOptimistic = (input: {
    localId: string;
    contenu: string;
    type?: MessageType;
    audioUrl?: string | null;
    offerAmount?: number | null;
  }) => {
    const optimistic = makeOptimisticMessage({
      localId: input.localId,
      senderId: myId,
      recipientId: otherId,
      annonceId,
      contenu: input.contenu,
      type: input.type,
      audioUrl: input.audioUrl,
      offerAmount: input.offerAmount,
    });
    setMessages((prev) => [...prev, optimistic]);
    return optimistic;
  };

  const doSend = async (payload: {
    contenu: string;
    type?: MessageType;
    audioUrl?: string | null;
    offerAmount?: number | null;
    audioBlob?: Blob | null;
  }) => {
    if (!isUuid(otherId) || !isUuid(myId)) {
      toast.error("Destinataire introuvable. Rouvrez la conversation depuis l'annonce.");
      return false;
    }
    if (myId === otherId && !ALLOW_SELF_MESSAGE) {
      toast.error("Vous ne pouvez pas vous envoyer de message.");
      return false;
    }

    const localId = `opt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let localAudioUrl = payload.audioUrl ?? null;
    if (payload.audioBlob && !localAudioUrl) {
      localAudioUrl = URL.createObjectURL(payload.audioBlob);
    }

    pushOptimistic({
      localId,
      contenu: payload.contenu,
      type: payload.type,
      audioUrl: localAudioUrl,
      offerAmount: payload.offerAmount,
    });
    broadcastTyping(false);

    // Conversations démo : envoi local uniquement (pas d'API).
    if (isDemoOtherId(otherId)) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === localId || m._localId === localId
            ? { ...m, _status: "sent", id: `demo_sent_${Date.now()}` }
            : m,
        ),
      );
      return true;
    }

    const markFailed = () => {
      setMessages((prev) =>
        prev.map((m) => (m.id === localId || m._localId === localId ? { ...m, _status: "failed" } : m)),
      );
    };

    // Hors-ligne → file d'attente
    if (!navigator.onLine) {
      try {
        let audioBlobId: string | null = null;
        if (payload.audioBlob) {
          audioBlobId = await stashAudioBlob(payload.audioBlob);
        }
        const entry = enqueueMessage({
          senderId: myId,
          recipientId: otherId,
          annonceId,
          contenu: payload.contenu,
          type: payload.type ?? "text",
          offerAmount: payload.offerAmount ?? null,
          audioBlobId,
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === localId
              ? { ...m, id: entry.localId, _localId: entry.localId, _status: "pending" }
              : m,
          ),
        );
        toast.message("Hors ligne", { description: "Le message sera envoyé dès la reconnexion." });
        return true;
      } catch (e) {
        markFailed();
        toast.error("Impossible de mettre le message en file", {
          description: e instanceof Error ? e.message : String(e),
        });
        return false;
      }
    }

    try {
      let audioUrl = payload.audioUrl ?? null;
      if (payload.audioBlob && !audioUrl) {
        audioUrl = await uploadAudioMessage(myId, payload.audioBlob);
      }
      const row = await sendMessage({
        senderId: myId,
        recipientId: otherId,
        annonceId,
        contenu: payload.contenu,
        type: payload.type,
        audioUrl,
        offerAmount: payload.offerAmount,
      });
      setMessages((prev) => {
        const without = prev.filter((m) => m.id !== localId && m._localId !== localId);
        if (without.some((m) => m.id === row.id)) return without;
        return [...without, { ...row, _status: "sent" }];
      });
      return true;
    } catch (e) {
      const msg = String((e as Error).message || e);
      markFailed();
      if (msg.includes("bloqué")) {
        toast.error("Communication bloquée : message non envoyé.");
      } else if (msg.includes("Auto-contact")) {
        toast.error("Vous ne pouvez pas vous envoyer de message.");
      } else {
        toast.error("Envoi impossible", { description: msg });
      }
      return false;
    }
  };

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    const val = text.trim();
    setText("");
    const ok = await doSend({ contenu: val, type: "text" });
    if (!ok && navigator.onLine) setText(val);
  };

  const handleSendOffer = async () => {
    const amount = Number(offerValue.replace(/\s/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) return;
    await doSend({
      contenu: `Je vous propose ${formatFCFA(amount)}`,
      type: "offer",
      offerAmount: amount,
    });
    setOfferValue("");
    setShowOffer(false);
  };

  const handleBlockToggle = () => {
    setMenuOpen(false);
    setConfirmKind(blocked ? "unblock" : "block");
  };

  const handleReport = () => {
    setMenuOpen(false);
    setReportMotif("");
    setReportOpen(true);
  };

  const handleDeleteConversation = () => {
    setMenuOpen(false);
    setConfirmKind("deleteConv");
  };

  const runConfirmedAction = async () => {
    const kind = confirmKind;
    setConfirmKind(null);
    if (kind === "unblock") {
      await unblockUser(myId, otherId);
      setBlocked(false);
      return;
    }
    if (kind === "block") {
      await blockUser(myId, otherId);
      setBlocked(true);
      return;
    }
    if (kind === "deleteConv") {
      if (isDemoOtherId(otherId)) {
        toast.success("Conversation démo masquée.");
        navigate({ to: "/messages", search: {} });
        return;
      }
      try {
        await deleteConversation(myId, otherId, annonceId);
        toast.success("Conversation supprimée.");
        navigate({ to: "/messages", search: {} });
      } catch (e) {
        toast.error("Erreur", { description: (e as Error).message });
      }
      return;
    }
    if (kind === "deleteMsg" && pendingDeleteMsgId) {
      const id = pendingDeleteMsgId;
      setPendingDeleteMsgId(null);
      setMessages((prev) => prev.filter((x) => x.id !== id && x._localId !== id));
      try {
        await deleteMessage(id, myId);
        toast.success("Message supprimé");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Impossible de supprimer.");
        const rows = await fetchThreadMessages(myId, otherId, annonceId).catch(() => null);
        if (rows) setMessages(rows);
      }
    }
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      {/* Header tchat — contact + actions */}
      <div className="relative z-50 shrink-0 border-b border-emerald-900/10 bg-gradient-to-r from-white via-white to-amber-50/35 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              try {
                haptic(10);
              } catch {
                /* ignore */
              }
              onBackToList();
            }}
            aria-label={returnToOrigin ? "Retour à l'annonce" : "Retour aux discussions"}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-semibold text-emerald-800 transition-colors hover:text-emerald-950",
              "max-md:-ml-1 max-md:rounded-full max-md:p-2 max-md:hover:bg-emerald-50",
              "md:rounded-xl md:border md:border-slate-200/80 md:bg-white md:px-3 md:py-2 md:shadow-sm",
            )}
          >
            <ArrowLeft className="h-5 w-5 md:hidden" />
            <span className="hidden md:inline">
              {returnToOrigin ? "← Retour à l'annonce" : "← Retour"}
            </span>
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <ContactAvatar
              name={otherName}
              photoUrl={otherPhotoUrl}
              sizeClass="h-10 w-10 text-sm"
              online={!blocked && otherOnline}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-gray-900">{otherName}</div>
              <div className="truncate text-[11px] text-gray-500">
                {blocked
                  ? "Bloqué"
                  : !online
                    ? "Vous êtes hors ligne"
                    : otherTyping
                      ? "En train d'écrire…"
                      : otherOnline
                        ? "En ligne"
                        : "Hors ligne"}
              </div>
            </div>
          </div>

          {otherPhone && !blocked ? (
            <button
              type="button"
              aria-label={`Appeler ${otherName}`}
              onClick={() => {
                const href = `tel:${otherPhone.replace(/[^\d+]/g, "")}`;
                if (href === "tel:") return;
                openTelDialer(href);
              }}
              className="shrink-0 rounded-full p-2 text-emerald-800 transition-colors hover:bg-emerald-50"
            >
              <Phone className="h-5 w-5" strokeWidth={1.75} />
            </button>
          ) : null}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Menu"
              className="rounded-full p-2 transition-colors hover:bg-emerald-50"
            >
              <MoreVertical className="h-5 w-5 text-emerald-800" />
            </button>
            {menuOpen && (
              <div className="panel-enter absolute right-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-xl shadow-emerald-950/10">
                {annonce && !isDemoOtherId(otherId) && (
                  <Link
                    to="/annonce/$id"
                    params={{ id: annonce.id }}
                    className="flex items-center gap-2 w-full px-3 py-3 text-sm text-left hover:bg-gray-50 sm:hidden"
                    onClick={() => setMenuOpen(false)}
                  >
                    <ExternalLink className="w-4 h-4" /> Voir l&apos;annonce
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleBlockToggle}
                  className="flex items-center gap-2 w-full px-3 py-3 text-sm text-left hover:bg-gray-50 transition-colors"
                >
                  <Ban className="w-4 h-4" /> {blocked ? "Débloquer" : "Bloquer"} l&apos;utilisateur
                </button>
                <button
                  type="button"
                  onClick={handleReport}
                  className="flex items-center gap-2 w-full px-3 py-3 text-sm text-left hover:bg-gray-50 transition-colors text-agro-orange-dark"
                >
                  <Flag className="w-4 h-4" /> Signaler
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConversation}
                  className="flex items-center gap-2 w-full px-3 py-3 text-sm text-left hover:bg-gray-50 transition-colors text-destructive"
                >
                  <Trash2 className="w-4 h-4" /> Supprimer la conversation
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Carte produit épinglée sous le header */}
      {annonce ? (
        <div className="shrink-0 border-b border-emerald-900/10 bg-emerald-50/50 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-emerald-900/10 bg-white px-2 py-1.5 shadow-sm shadow-emerald-950/5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-emerald-900/10 bg-emerald-50">
              {annoncePhoto ? (
                <img src={annoncePhoto} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-700">
                  <Package className="h-4 w-4" aria-hidden />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-slate-800">
                {[annonce.titre, annonce.quantite].map((s) => s?.trim()).filter(Boolean).join(" - ")}
              </div>
              <div className="text-[11px] font-extrabold tabular-nums text-emerald-700">
                {formatFCFA(annonce.prix)}
              </div>
            </div>
            {!isDemoOtherId(otherId) ? (
              <Link
                to="/annonce/$id"
                params={{ id: annonce.id }}
                className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-900/10 bg-white px-2.5 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-50 sm:inline-flex"
              >
                <ExternalLink className="h-3 w-3" />
                Voir
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-6 md:space-y-4"
      >
        {loadingThread ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className={`h-12 max-w-[70%] rounded-2xl shimmer ${i % 2 === 0 ? "ml-auto" : ""}`}
              />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-gray-500">
            Écrivez le premier message à {otherName}.
          </p>
        ) : (
          messages.map((m) => (
            <MessageBubble
              key={m._localId ?? m.id}
              m={m}
              mine={m.sender_id === myId}
              onDelete={
                m.sender_id === myId && !m.id.startsWith("opt_") && m._status !== "pending"
                  ? () => {
                      setPendingDeleteMsgId(m.id);
                      setConfirmKind("deleteMsg");
                    }
                  : undefined
              }
              onAcceptOffer={
                !blocked && m.type === "offer" && m.sender_id !== myId && m.offer_amount != null
                  ? () => {
                      void (async () => {
                        const { acceptOfferAndReserve } = await import("@/lib/offers");
                        const result = await acceptOfferAndReserve({
                          annonceId,
                          messageId: m.id.startsWith("opt_") ? null : m.id,
                          amountFcfa: m.offer_amount!,
                          buyerId: m.sender_id,
                          sellerId: myId,
                        });
                        await doSend({
                          type: "system",
                          contenu: result.message,
                        });
                      })();
                    }
                  : undefined
              }
              onCounterOffer={
                !blocked && m.type === "offer" && m.sender_id !== myId && m.offer_amount != null
                  ? () => {
                      setOfferValue(String(m.offer_amount ?? ""));
                      setShowOffer(true);
                    }
                  : undefined
              }
            />
          ))
        )}
        {otherTyping && !loadingThread && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm bg-gray-200 px-4 py-3 text-xs text-gray-500">
              <span className="inline-flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-600 [animation-delay:0ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-600 [animation-delay:120ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-gray-600 [animation-delay:240ms]" />
              </span>
            </div>
          </div>
        )}
      </div>

      {showOffer && !blocked && (
        <div className="panel-enter flex items-center gap-2 border-t border-emerald-900/10 bg-amber-50/40 px-4 py-2">
          <input
            type="number"
            inputMode="numeric"
            value={offerValue}
            onChange={(e) => setOfferValue(e.target.value)}
            placeholder="Montant en FCFA"
            className="agro-input flex-1 !h-10"
          />
          <button
            type="button"
            onClick={() => void handleSendOffer()}
            disabled={!offerValue}
            className="h-10 rounded-xl bg-[#A93B2B] px-4 text-xs font-bold text-white shadow-sm disabled:opacity-40"
          >
            Envoyer
          </button>
        </div>
      )}

      {blocked ? (
        <div className="border-t border-emerald-900/10 bg-white px-4 py-3 text-center text-xs text-slate-500">
          Communication bloquée.
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSendText(e)}
          className="mt-auto flex w-full shrink-0 items-center gap-3 border-t border-emerald-900/10 bg-gradient-to-r from-white via-white to-emerald-50/30 p-4 md:border-gray-100 md:bg-white"
        >
          <div
            className="flex shrink-0 items-center gap-1"
            role="group"
            aria-label="Pièce jointe et note vocale"
          >
            <ImageAttachButton
              userId={myId}
              onUploaded={(path) => {
                void doSend({
                  contenu: path.startsWith("http") ? path : `[image]${path}`,
                  type: "text",
                });
              }}
            />
            <button
              type="button"
              onClick={() => setShowOffer((v) => !v)}
              aria-label="Faire une offre"
              className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full text-orange-700 transition-colors hover:bg-orange-50 sm:flex"
            >
              <Tag className="h-5 w-5" strokeWidth={1.75} />
            </button>
            {!online && (
              <button
                type="button"
                onClick={() => void syncMessageQueue()}
                aria-label="Synchroniser la file hors-ligne"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100"
              >
                <Clock className="h-5 w-5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* Champ message au centre */}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            rows={1}
            enterKeyHint="enter"
            placeholder={online ? "Message…" : "Hors ligne…"}
            aria-label="Message texte"
            className="max-h-24 min-h-[40px] flex-1 resize-none overflow-y-auto rounded-full border border-emerald-900/10 bg-white px-4 py-2 text-sm leading-5 text-slate-900 placeholder:text-slate-500 shadow-sm shadow-emerald-950/5 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />

          {/* Micro / Envoi à droite */}
          {text.trim() ? (
            <button
              type="submit"
              aria-label="Envoyer le message"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-700 text-white shadow-md shadow-emerald-900/25 ring-1 ring-emerald-900/10 transition-transform active:scale-95"
            >
              <Send className="h-5 w-5" />
            </button>
          ) : (
            <AudioRecordButton
              onRecorded={(blob, durationSec) => {
                void doSend({
                  contenu: encodeAudioContenu(durationSec),
                  type: "audio",
                  audioBlob: blob,
                });
              }}
            />
          )}
        </form>
      )}

      <ConfirmModal
        open={confirmKind === "block"}
        title={`Bloquer ${otherName} ?`}
        description="Vous ne recevrez plus de messages de cet utilisateur."
        confirmLabel="Bloquer"
        danger
        onClose={() => setConfirmKind(null)}
        onConfirm={() => void runConfirmedAction()}
      />
      <ConfirmModal
        open={confirmKind === "unblock"}
        title={`Débloquer ${otherName} ?`}
        confirmLabel="Débloquer"
        onClose={() => setConfirmKind(null)}
        onConfirm={() => void runConfirmedAction()}
      />
      <ConfirmModal
        open={confirmKind === "deleteConv"}
        title="Supprimer la conversation ?"
        description="Voulez-vous supprimer l'intégralité de cette conversation ?"
        confirmLabel="Supprimer"
        danger
        onClose={() => setConfirmKind(null)}
        onConfirm={() => void runConfirmedAction()}
      />
      <ConfirmModal
        open={confirmKind === "deleteMsg"}
        title="Supprimer ce message ?"
        description="Le message sera retiré de la discussion."
        confirmLabel="Supprimer"
        danger
        onClose={() => {
          setConfirmKind(null);
          setPendingDeleteMsgId(null);
        }}
        onConfirm={() => void runConfirmedAction()}
      />
      <AppModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Signaler ${otherName}`}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="flex-1 h-11 rounded-2xl border border-border text-sm font-bold"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={!reportMotif.trim()}
              onClick={() => {
                const motif = reportMotif.trim();
                if (!motif) return;
                setReportOpen(false);
                void reportUser(myId, otherId, motif)
                  .then(() => toast.success("Signalement transmis à l'administrateur."))
                  .catch((e) => toast.error("Erreur", { description: (e as Error).message }));
              }}
              className="flex-[1.2] h-11 rounded-2xl bg-agro-orange text-white text-sm font-bold disabled:opacity-40"
            >
              Envoyer
            </button>
          </div>
        }
      >
        <label className="block">
          <span className="agro-label">Motif</span>
          <textarea
            value={reportMotif}
            onChange={(e) => setReportMotif(e.target.value)}
            rows={3}
            className="agro-input mt-1 min-h-[5rem] py-2"
            placeholder="Décrivez le problème…"
          />
        </label>
      </AppModal>
    </div>
  );
}

function MessageBubble({
  m,
  mine,
  onAcceptOffer,
  onCounterOffer,
  onDelete,
}: {
  m: UiMessage;
  mine: boolean;
  onAcceptOffer?: () => void;
  onCounterOffer?: () => void;
  onDelete?: () => void;
}) {
  const time = new Date(m.created_at).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const isOffer = m.type === "offer";
  const isAudio = m.type === "audio";
  const isAvailability = m.type === "availability";
  const isSystem = m.type === "system";
  const pending = m._status === "pending";
  const failed = m._status === "failed";
  const canRespond = !mine && isOffer && m.offer_amount != null && (onAcceptOffer || onCounterOffer);

  if (isSystem) {
    return (
      <div className="flex justify-center px-2">
        <div className="max-w-[90%] rounded-full bg-agro-green/10 border border-agro-green/20 px-4 py-1.5 text-[11px] font-semibold text-agro-green-dark text-center">
          {m.contenu}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group flex",
        mine ? "justify-end" : "justify-start",
        pending && "opacity-80",
        "md:w-full",
      )}
    >
      <div
        className={cn(
          "relative max-w-[80%]",
          mine ? "pr-1" : "",
          /* Parent md:w-full → max-w-[70%] se calcule sur la colonne chat (pas de largeur cyclique) */
          "md:w-fit md:max-w-[70%] md:shrink-0 md:break-words",
        )}
      >
        {mine && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="Supprimer le message"
            title="Supprimer"
            className="absolute -left-9 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity
              w-7 h-7 rounded-full bg-destructive/10 text-destructive flex items-center justify-center hover:bg-destructive/20"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <div
          className={cn(
            "max-w-md rounded-2xl px-4 py-2.5 text-sm shadow-sm",
            "md:w-fit md:max-w-full md:break-words",
            mine
              ? "rounded-tr-none border border-emerald-200/60 bg-emerald-50 text-emerald-950"
              : "rounded-tl-none border border-emerald-900/8 bg-white text-slate-800",
            isOffer && "ring-2 ring-amber-400/35",
            failed && "ring-2 ring-destructive/40",
          )}
        >
          {isOffer && (
            <div className={`text-[10px] font-bold uppercase tracking-wide mb-1 ${mine ? "text-emerald-800/80" : "text-agro-orange-dark"}`}>
              Offre de prix
            </div>
          )}
          {isAvailability && (
            <div className={`text-[10px] font-bold uppercase tracking-wide mb-1 ${mine ? "text-emerald-800/80" : "text-agro-green-dark"}`}>
              Question disponibilité
            </div>
          )}
          {isAudio ? (
            <AudioPlayer
              path={m.audio_url || ""}
              mine={mine}
              durationSec={parseAudioDurationSec(m.contenu)}
            />
          ) : isOffer && m.offer_amount != null ? (
            <div className="space-y-0.5">
              <div className="text-base font-extrabold tracking-tight tabular-nums">{formatFCFA(m.offer_amount)}</div>
              {m.contenu && (
                <div className={`text-xs whitespace-pre-wrap break-words ${mine ? "text-emerald-900/80" : "text-gray-600"}`}>
                  {m.contenu}
                </div>
              )}
            </div>
          ) : isImageMessage(m.contenu) ? (
            <ChatImage contenu={m.contenu} />
          ) : (
            <div className="whitespace-pre-wrap break-words">{m.contenu}</div>
          )}
          {canRespond && (
            <div className="mt-2 flex gap-2">
              {onAcceptOffer && (
                <button
                  type="button"
                  onClick={onAcceptOffer}
                  className="h-7 px-2.5 rounded-lg bg-agro-green text-white text-[10px] font-bold"
                >
                  Accepter
                </button>
              )}
              {onCounterOffer && (
                <button
                  type="button"
                  onClick={onCounterOffer}
                  className="h-7 px-2.5 rounded-lg bg-agro-orange/15 text-agro-orange-dark text-[10px] font-bold border border-agro-orange/30"
                >
                  Contre-offre
                </button>
              )}
            </div>
          )}
          <div
            className={`flex items-center justify-end gap-1 text-[10px] mt-0.5 ${
              mine ? "text-emerald-800/70" : "text-gray-500"
            }`}
          >
            <span>{time}</span>
            {mine && pending && <Loader2 className="w-3 h-3 animate-spin" aria-label="Envoi…" />}
            {mine && failed && <AlertCircle className="w-3 h-3 text-destructive" aria-label="Échec" />}
            {mine && !pending && !failed && (m.lu ? <CheckCheck className="w-3 h-3" /> : <Check className="w-3 h-3" />)}
            {mine && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                aria-label="Supprimer"
                className="ml-0.5 sm:hidden opacity-80"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function isImageMessage(contenu: string) {
  if (!contenu) return false;
  if (contenu.startsWith("[image]")) return true;
  return /^https?:\/\/.+\.(jpe?g|png|gif|webp)(\?.*)?$/i.test(contenu);
}

function ChatImage({ contenu }: { contenu: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const path = contenu.startsWith("[image]") ? contenu.slice(7) : contenu;

  useEffect(() => {
    let cancelled = false;
    if (path.startsWith("http") || path.startsWith("blob:")) {
      setUrl(path);
      return;
    }
    signedUrl(path).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (!url) {
    return <div className="h-32 w-40 rounded-lg bg-black/10 animate-pulse" />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      <img src={url} alt="Pièce jointe" className="max-w-[220px] max-h-52 rounded-lg object-cover" />
    </a>
  );
}

function ImageAttachButton({
  userId,
  onUploaded,
}: {
  userId: string;
  onUploaded: (path: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onPick = async (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `messages/${userId}/img-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("annonces").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      onUploaded(path);
    } catch (e) {
      toast.error("Envoi de l'image impossible", {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        aria-label="Joindre une image"
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      </button>
    </>
  );
}

function AudioPlayer({
  path,
  mine,
  durationSec,
}: {
  path: string;
  mine: boolean;
  durationSec?: number | null;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [metaDuration, setMetaDuration] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const displaySec =
    durationSec != null && durationSec > 0
      ? durationSec
      : metaDuration != null && metaDuration > 0
        ? metaDuration
        : null;

  useEffect(() => {
    let cancelled = false;
    if (!path) return;
    if (path.startsWith("http") || path.startsWith("blob:")) {
      setUrl(path);
    } else {
      signedUrl(path, 60 * 60 * 24).then((u) => {
        if (!cancelled) setUrl(u);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [path]);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      el.play().catch(() => undefined);
    }
  };

  return (
    <div className="flex items-center gap-2 min-w-[140px]">
      <button
        type="button"
        onClick={toggle}
        disabled={!url}
        className={`flex items-center justify-center w-8 h-8 rounded-full ${
          mine ? "bg-emerald-600/15 text-emerald-800" : "bg-agro-green text-white"
        } disabled:opacity-40`}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
      </button>
      <div className={`flex-1 h-1 rounded-full overflow-hidden ${mine ? "bg-emerald-200" : "bg-agro-green/30"}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-150 ${mine ? "bg-emerald-600" : "bg-agro-green"}`}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
      {displaySec != null && (
        <span
          className={`shrink-0 text-[11px] font-semibold tabular-nums ${
            mine ? "text-emerald-800/80" : "text-slate-500"
          }`}
        >
          {formatAudioClock(displaySec)}
        </span>
      )}
      {url && (
        <audio
          ref={audioRef}
          src={url}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setProgress(0);
          }}
          onLoadedMetadata={() => {
            const el = audioRef.current;
            if (!el || !el.duration || !Number.isFinite(el.duration)) return;
            setMetaDuration(el.duration);
          }}
          onTimeUpdate={() => {
            const el = audioRef.current;
            if (!el || !el.duration || !Number.isFinite(el.duration)) return;
            setProgress(el.currentTime / el.duration);
          }}
          preload="metadata"
        />
      )}
    </div>
  );
}

function AudioWaveform({ levels }: { levels: number[] }) {
  return (
    <div className="flex h-10 flex-1 items-center gap-[3px] px-1" aria-hidden>
      {levels.map((lv, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-white/95 transition-[height] duration-75"
          style={{ height: `${Math.round(10 + lv * 28)}px` }}
        />
      ))}
    </div>
  );
}

function AudioRecordButton({
  onRecorded,
}: {
  onRecorded: (blob: Blob, durationSec: number) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: 28 }, () => 0.15));
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const elapsedRef = useRef(0);

  const stopWaveform = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLevels(Array.from({ length: 28 }, () => 0.15));
  }, []);

  const startWaveform = useCallback((stream: MediaStream) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const bars: number[] = [];
        const n = 28;
        const step = Math.max(1, Math.floor(data.length / n));
        for (let i = 0; i < n; i++) {
          bars.push(Math.max(0.12, Math.min(1, data[i * step]! / 220)));
        }
        setLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* Analyseur non supporté — barre statique */
    }
  }, []);

  const stop = useCallback(() => {
    recRef.current?.stop();
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopWaveform();
  }, [stopWaveform]);

  const cancel = useCallback(() => {
    chunksRef.current = [];
    const rec = recRef.current;
    if (rec && rec.state !== "inactive") {
      rec.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setRecording(false);
        setElapsed(0);
      };
      rec.stop();
    } else {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setRecording(false);
      setElapsed(0);
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopWaveform();
  }, [stopWaveform]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const durationSec = Math.max(1, elapsedRef.current);
        setRecording(false);
        setElapsed(0);
        elapsedRef.current = 0;
        stopWaveform();
        if (blob.size > 0) onRecorded(blob, durationSec);
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setElapsed(0);
      elapsedRef.current = 0;
      haptic(12);
      startWaveform(stream);
      timerRef.current = window.setInterval(() => {
        setElapsed((e) => {
          const next = e + 1 >= 60 ? 60 : e + 1;
          elapsedRef.current = next;
          if (e + 1 >= 60) stop();
          return next;
        });
      }, 1000);
    } catch {
      alert("Micro non disponible.");
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopWaveform();
      if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stopWaveform]);

  if (recording) {
    return (
      <div className="absolute inset-0 z-20 flex items-center gap-2 bg-white px-3 py-3 dark:bg-black">
        <button
          type="button"
          onClick={cancel}
          aria-label="Annuler l'enregistrement"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-700"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex flex-1 items-center gap-2 rounded-full bg-red-500 px-3 py-2 shadow-md min-w-0">
          <span className="text-xs font-bold tabular-nums text-white shrink-0 w-8">{elapsed}s</span>
          <AudioWaveform levels={levels} />
          <button
            type="button"
            onClick={() => {
              haptic(10);
              stop();
            }}
            aria-label="Envoyer le message vocal"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-red-600 shadow"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={start}
      aria-label="Enregistrer un message vocal"
      className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-600 text-white shadow-md transition-transform active:scale-95"
    >
      <Mic className="h-5 w-5" strokeWidth={2.25} />
      <span className="sr-only">Appuyer pour parler</span>
    </button>
  );
}
