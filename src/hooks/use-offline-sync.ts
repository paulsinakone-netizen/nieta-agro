import { useEffect, useState } from "react";
import { subscribe, syncQueue, getState } from "@/lib/offline-queue";
import {
  subscribeMessageQueue,
  syncMessageQueue,
  getMessageQueueState,
} from "@/lib/message-queue";
import { syncOfflineProfileAndFavorites } from "@/lib/favorites";

/**
 * Hook global : synchronise annonces + messages + favoris/profil hors-ligne
 * dès que la connexion revient.
 */
export function useOfflineSync() {
  const [annonceState, setAnnonceState] = useState(() => getState());
  const [messageState, setMessageState] = useState(() => getMessageQueueState());

  useEffect(() => {
    const unsubA = subscribe(setAnnonceState);
    const unsubM = subscribeMessageQueue(setMessageState);

    const attempt = () => {
      void syncQueue();
      void syncMessageQueue();
      void syncOfflineProfileAndFavorites();
    };

    attempt();
    window.addEventListener("online", attempt);
    window.addEventListener("focus", attempt);

    return () => {
      unsubA();
      unsubM();
      window.removeEventListener("online", attempt);
      window.removeEventListener("focus", attempt);
    };
  }, []);

  return {
    online: annonceState.online,
    pending: annonceState.pending + messageState.pending,
    pendingAnnonces: annonceState.pending,
    pendingMessages: messageState.pending,
    syncing: annonceState.syncing || messageState.syncing,
  };
}
