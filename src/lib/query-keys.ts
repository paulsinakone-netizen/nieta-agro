/** Clés TanStack Query — cache SWR partagé (annonces, messagerie). */
export const queryKeys = {
  annonces: ["annonces"] as const,
  conversations: (userId: string) => ["conversations", userId] as const,
  planStatus: ["planStatus"] as const,
} as const;
