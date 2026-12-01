import { supabase } from "@/integrations/supabase/client";
import { getBlob, deleteBlob, putBlob, newBlobId } from "@/lib/blob-store";
import { sendMessage, type MessageType, type DbMessage } from "@/lib/messaging";

const KEY = "agroconnect.message_queue.v1";

export type PendingChatMessage = {
  localId: string;
  createdAt: number;
  attempts: number;
  lastError?: string;
  payload: {
    senderId: string;
    recipientId: string;
    annonceId: string | null;
    contenu: string;
    type: MessageType;
    offerAmount?: number | null;
    /** Blob IndexedDB pour les messages audio hors-ligne. */
    audioBlobId?: string | null;
  };
};

type Listener = (state: { pending: number; syncing: boolean }) => void;
const listeners = new Set<Listener>();
let syncing = false;

function isBrowser() {
  return typeof window !== "undefined";
}

function read(): PendingChatMessage[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingChatMessage[]) : [];
  } catch {
    return [];
  }
}

function write(items: PendingChatMessage[]) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* quota */
  }
  notify();
}

function notify() {
  const state = getMessageQueueState();
  listeners.forEach((l) => l(state));
}

export function getMessageQueueState() {
  return { pending: read().length, syncing };
}

export function subscribeMessageQueue(listener: Listener): () => void {
  listeners.add(listener);
  listener(getMessageQueueState());
  return () => {
    listeners.delete(listener);
  };
}

export function enqueueMessage(payload: PendingChatMessage["payload"]): PendingChatMessage {
  const entry: PendingChatMessage = {
    localId: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    attempts: 0,
    payload,
  };
  write([...read(), entry]);
  return entry;
}

export function removeMessageFromQueue(localId: string) {
  write(read().filter((e) => e.localId !== localId));
}

/** Stocke un blob audio pour envoi différé. */
export async function stashAudioBlob(blob: Blob): Promise<string> {
  const id = newBlobId("audio");
  await putBlob(id, blob);
  return id;
}

export type MessageSyncedDetail = {
  localId: string;
  message: DbMessage;
};

/** Vide la file de messages hors-ligne. */
export async function syncMessageQueue(): Promise<{ synced: number; failed: number }> {
  if (!isBrowser() || syncing) return { synced: 0, failed: 0 };
  if (!navigator.onLine) return { synced: 0, failed: 0 };

  const queue = read();
  if (queue.length === 0) return { synced: 0, failed: 0 };

  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { synced: 0, failed: 0 };

  syncing = true;
  notify();

  let synced = 0;
  let failed = 0;

  for (const entry of queue) {
    try {
      let audioUrl: string | null = null;
      if (entry.payload.audioBlobId) {
        const blob = await getBlob(entry.payload.audioBlobId).catch(() => null);
        if (blob) {
          const path = `messages/${entry.payload.senderId}/audio-${Date.now()}.webm`;
          const { error: upErr } = await supabase.storage.from("annonces").upload(path, blob, {
            contentType: blob.type || "audio/webm",
            upsert: false,
          });
          if (upErr) throw upErr;
          audioUrl = path;
        }
      }

      const message = await sendMessage({
        senderId: entry.payload.senderId,
        recipientId: entry.payload.recipientId,
        annonceId: entry.payload.annonceId,
        contenu: entry.payload.contenu,
        type: entry.payload.type,
        audioUrl,
        offerAmount: entry.payload.offerAmount ?? null,
      });

      if (entry.payload.audioBlobId) {
        await deleteBlob(entry.payload.audioBlobId).catch(() => undefined);
      }

      removeMessageFromQueue(entry.localId);
      synced++;

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent<MessageSyncedDetail>("agro:message-synced", {
            detail: { localId: entry.localId, message },
          }),
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      write(
        read().map((e) =>
          e.localId === entry.localId
            ? { ...e, attempts: e.attempts + 1, lastError: message }
            : e,
        ),
      );
      failed++;
    }
  }

  syncing = false;
  notify();
  return { synced, failed };
}
