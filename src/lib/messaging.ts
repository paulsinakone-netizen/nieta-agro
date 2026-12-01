// Messagerie temps réel avec Supabase.
import { supabase } from "@/integrations/supabase/client";

export type MessageType = "text" | "audio" | "offer" | "availability" | "system";

export type DbMessage = {
  id: string;
  annonce_id: string | null;
  sender_id: string;
  recipient_id: string;
  contenu: string;
  type: MessageType;
  audio_url: string | null;
  offer_amount: number | null;
  lu: boolean;
  lu_at: string | null;
  created_at: string;
};

/** Message affiché côté UI (peut être optimiste / hors-ligne). */
export type UiMessage = DbMessage & {
  _status?: "pending" | "failed" | "sent";
  _localId?: string;
};

export type Conversation = {
  key: string; // `${annonce_id ?? "none"}:${otherUserId}`
  annonceId: string | null;
  otherUserId: string;
  otherName: string;
  /** Photo de profil résolue (URL affichable), sinon null. */
  otherPhotoUrl?: string | null;
  lastMessage: DbMessage;
  unread: number;
  annonceTitre?: string | null;
  /** Quantité annonce (ex. "50 sacs") — affichée à côté du titre. */
  annonceQuantite?: string | null;
  annoncePhoto?: string | null;
  /** Vendeur de l'annonce liée — pour filtre Achats / Ventes. */
  annonceVendeurId?: string | null;
};

/** Résout une URL signée pour un chemin dans le bucket `annonces`. */
export async function signedUrl(path: string, expiresIn = 60 * 60): Promise<string | null> {
  if (!path) return null;
  /* Anciennes valeurs DB = URL signée expirable → extraire le chemin et re-signer. */
  const match = path.match(/\/object\/(?:sign|public)\/annonces\/([^?]+)/);
  const storagePath = match ? decodeURIComponent(match[1]) : path;
  if (storagePath.startsWith("http")) return storagePath;
  const { data } = await supabase.storage.from("annonces").createSignedUrl(storagePath, expiresIn);
  return data?.signedUrl ?? null;
}

/** Photo profil / couverture : chemin storage ou ancienne URL signée → URL affichable. */
export async function resolveProfilePhotoUrl(
  raw: string | null | undefined,
): Promise<string | null> {
  if (!raw) return null;
  return signedUrl(raw).catch(() => null);
}

export async function uploadAudioMessage(userId: string, blob: Blob): Promise<string> {
  const path = `messages/${userId}/audio-${Date.now()}.webm`;
  const { error } = await supabase.storage.from("annonces").upload(path, blob, {
    contentType: blob.type || "audio/webm",
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function fetchConversations(myId: string): Promise<Conversation[]> {
  const { data: msgs, error } = await supabase
    .from("messages")
    .select("*")
    .or(`sender_id.eq.${myId},recipient_id.eq.${myId}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (msgs ?? []) as DbMessage[];

  const map = new Map<string, { last: DbMessage; unread: number; annonceId: string | null; otherUserId: string }>();
  for (const m of rows) {
    const otherId = m.sender_id === myId ? m.recipient_id : m.sender_id;
    const key = `${m.annonce_id ?? "none"}:${otherId}`;
    const existing = map.get(key);
    const isUnread = m.recipient_id === myId && !m.lu;
    if (!existing) {
      map.set(key, { last: m, unread: isUnread ? 1 : 0, annonceId: m.annonce_id, otherUserId: otherId });
    } else if (isUnread) {
      existing.unread += 1;
    }
  }

  const otherIds = Array.from(new Set(Array.from(map.values()).map((v) => v.otherUserId)));
  const names = new Map<string, string>();
  const avatars = new Map<string, string | null>();
  if (otherIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, nom, prenom, photo_url")
      .in("id", otherIds);
    await Promise.all(
      (profs ?? []).map(async (p) => {
        const full = [p.prenom, p.nom].filter(Boolean).join(" ").trim();
        names.set(p.id, full || "Utilisateur");
        avatars.set(p.id, await resolveProfilePhotoUrl(p.photo_url));
      }),
    );
  }

  const annonceIds = Array.from(
    new Set(
      Array.from(map.values())
        .map((v) => v.annonceId)
        .filter((id): id is string => !!id),
    ),
  );
  const titres = new Map<string, string>();
  const quantites = new Map<string, string | null>();
  const photos = new Map<string, string | null>();
  const vendeurs = new Map<string, string | null>();
  if (annonceIds.length > 0) {
    const { data: anns } = await supabase
      .from("annonces")
      .select("id, titre, quantite, photos, vendeur_id")
      .in("id", annonceIds);
    await Promise.all(
      (anns ?? []).map(async (a) => {
        titres.set(a.id, a.titre ?? "Annonce");
        quantites.set(a.id, a.quantite?.trim() || null);
        vendeurs.set(a.id, a.vendeur_id ?? null);
        const raw = (a.photos as string[] | null)?.[0] ?? null;
        photos.set(a.id, raw ? await signedUrl(raw) : null);
      }),
    );
  }

  return Array.from(map.entries())
    .map(([key, v]) => ({
      key,
      annonceId: v.annonceId,
      otherUserId: v.otherUserId,
      otherName: names.get(v.otherUserId) || "Utilisateur",
      otherPhotoUrl: avatars.get(v.otherUserId) ?? null,
      lastMessage: v.last,
      unread: v.unread,
      annonceTitre: v.annonceId ? titres.get(v.annonceId) ?? null : null,
      annonceQuantite: v.annonceId ? quantites.get(v.annonceId) ?? null : null,
      annoncePhoto: v.annonceId ? photos.get(v.annonceId) ?? null : null,
      annonceVendeurId: v.annonceId ? vendeurs.get(v.annonceId) ?? null : null,
    }))
    .filter((c) => !isConversationHiddenForUser(myId, c));
}

export async function fetchThreadMessages(
  myId: string,
  otherId: string,
  annonceId: string | null,
): Promise<DbMessage[]> {
  let q = supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${myId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${myId})`,
    )
    .order("created_at", { ascending: true });
  if (annonceId) q = q.eq("annonce_id", annonceId);
  else q = q.is("annonce_id", null);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as DbMessage[];
}

export async function sendMessage(input: {
  senderId: string;
  recipientId: string;
  annonceId: string | null;
  contenu: string;
  type?: MessageType;
  audioUrl?: string | null;
  offerAmount?: number | null;
}): Promise<DbMessage> {
  // En local / DEV : autoriser l'auto-contact pour faciliter les tests.
  if (input.senderId === input.recipientId && !import.meta.env.DEV) {
    throw new Error("Auto-contact interdit");
  }
  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: input.senderId,
      recipient_id: input.recipientId,
      annonce_id: input.annonceId,
      contenu: input.contenu,
      type: input.type ?? "text",
      audio_url: input.audioUrl ?? null,
      offer_amount: input.offerAmount ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as DbMessage;
}

export function makeOptimisticMessage(input: {
  localId: string;
  senderId: string;
  recipientId: string;
  annonceId: string | null;
  contenu: string;
  type?: MessageType;
  audioUrl?: string | null;
  offerAmount?: number | null;
}): UiMessage {
  return {
    id: input.localId,
    _localId: input.localId,
    _status: "pending",
    annonce_id: input.annonceId,
    sender_id: input.senderId,
    recipient_id: input.recipientId,
    contenu: input.contenu,
    type: input.type ?? "text",
    audio_url: input.audioUrl ?? null,
    offer_amount: input.offerAmount ?? null,
    lu: false,
    lu_at: null,
    created_at: new Date().toISOString(),
  };
}

export async function deleteMessage(messageId: string, senderId: string): Promise<void> {
  if (!messageId || messageId.startsWith("opt_")) {
    return;
  }
  const { error } = await supabase
    .from("messages")
    .delete()
    .eq("id", messageId)
    .eq("sender_id", senderId);
  if (error) throw error;
}

export async function markThreadRead(myId: string, otherId: string, annonceId: string | null) {
  let q = supabase
    .from("messages")
    .update({ lu: true, lu_at: new Date().toISOString() })
    .eq("recipient_id", myId)
    .eq("sender_id", otherId)
    .eq("lu", false);
  if (annonceId) q = q.eq("annonce_id", annonceId);
  else q = q.is("annonce_id", null);
  await q;
}

export async function countUnread(myId: string): Promise<number> {
  const { count } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", myId)
    .eq("lu", false);
  return count ?? 0;
}

export async function blockUser(blockerId: string, blockedId: string) {
  const { error } = await supabase.from("user_blocks").insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error && !String(error.message).includes("duplicate")) throw error;
}

export async function unblockUser(blockerId: string, blockedId: string) {
  await supabase.from("user_blocks").delete().eq("blocker_id", blockerId).eq("blocked_id", blockedId);
}

export async function isBlocked(myId: string, otherId: string): Promise<boolean> {
  const { data } = await supabase
    .from("user_blocks")
    .select("id")
    .eq("blocker_id", myId)
    .eq("blocked_id", otherId)
    .maybeSingle();
  return !!data;
}

export async function reportUser(reporterId: string, reportedId: string, motif: string) {
  const { error } = await supabase
    .from("user_reports")
    .insert({ reporter_id: reporterId, reported_id: reportedId, motif });
  if (error) throw error;
}

/** Conversations masquées côté utilisateur (clé = `${annonceId|none}:${otherUserId}` → ISO). */
const HIDDEN_CONVS_KEY = "agroconnect.hidden_conversations.v1";

type HiddenConversationsMap = Record<string, Record<string, string>>;

function readHiddenConversations(): HiddenConversationsMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(HIDDEN_CONVS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as HiddenConversationsMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeHiddenConversations(map: HiddenConversationsMap) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(HIDDEN_CONVS_KEY, JSON.stringify(map));
}

export function conversationThreadKey(annonceId: string | null, otherUserId: string): string {
  return `${annonceId ?? "none"}:${otherUserId}`;
}

/** Masque un fil jusqu'à un éventuel message plus récent que `hiddenAt`. */
export function hideConversationLocally(
  myId: string,
  threadKey: string,
  hiddenAt = new Date().toISOString(),
) {
  const map = readHiddenConversations();
  map[myId] = { ...(map[myId] ?? {}), [threadKey]: hiddenAt };
  writeHiddenConversations(map);
}

function isConversationHiddenForUser(myId: string, conv: Conversation): boolean {
  const hiddenAt = readHiddenConversations()[myId]?.[conv.key];
  if (!hiddenAt) return false;
  return new Date(conv.lastMessage.created_at).getTime() <= new Date(hiddenAt).getTime();
}

/**
 * Supprime la conversation pour l'utilisateur courant :
 * masquage local + suppression best-effort des messages en base.
 */
export async function deleteConversation(
  myId: string,
  otherId: string,
  annonceId: string | null,
): Promise<void> {
  const key = conversationThreadKey(annonceId, otherId);
  hideConversationLocally(myId, key);

  // Messages envoyés par moi
  {
    let q = supabase.from("messages").delete().eq("sender_id", myId).eq("recipient_id", otherId);
    if (annonceId) q = q.eq("annonce_id", annonceId);
    else q = q.is("annonce_id", null);
    await q;
  }
  // Messages reçus (si la politique RLS le permet)
  {
    let q = supabase.from("messages").delete().eq("sender_id", otherId).eq("recipient_id", myId);
    if (annonceId) q = q.eq("annonce_id", annonceId);
    else q = q.is("annonce_id", null);
    await q;
  }
}
