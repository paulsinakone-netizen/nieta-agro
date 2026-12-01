import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchConversations, type Conversation } from "@/lib/messaging";
import { queryKeys } from "@/lib/query-keys";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_USER_ID } from "@/lib/demo-auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Prefetch silencieux des conversations (hover / focus sur l'onglet Messagerie).
 */
export async function prefetchConversations(queryClient: ReturnType<typeof useQueryClient>) {
  try {
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;
    if (!uid || uid === DEMO_USER_ID) return;
    await queryClient.prefetchQuery({
      queryKey: queryKeys.conversations(uid),
      queryFn: () => fetchConversations(uid),
      staleTime: 30_000,
    });
  } catch {
    /* hors ligne / non connecté */
  }
}

export function useConversationsQuery(myId: string | null) {
  const canFetch =
    !!myId && UUID_RE.test(myId) && myId !== DEMO_USER_ID;
  return useQuery<Conversation[]>({
    queryKey: queryKeys.conversations(myId ?? "anon"),
    queryFn: () => fetchConversations(myId!),
    enabled: canFetch,
    staleTime: 30_000,
    gcTime: 1000 * 60 * 60,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: (prev) => prev,
  });
}
