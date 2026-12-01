import type { Conversation, DbMessage, UiMessage } from "@/lib/messaging";

/** IDs de démo (UUID valides) — jamais envoyés à Supabase. */
export const DEMO_OTHER = {
  samba: "d1111111-1111-4111-a111-111111111111",
  coopSikasso: "d2222222-2222-4222-a222-222222222222",
  aminata: "d3333333-3333-4333-a333-333333333333",
} as const;

const DEMO_ANNONCE = {
  samba: "e1111111-1111-4111-a111-111111111111",
  coopSikasso: "e2222222-2222-4222-a222-222222222222",
  aminata: null as string | null,
};

export { DEMO_ANNONCE };

const DEMO_IDS = new Set<string>(Object.values(DEMO_OTHER));

export function isDemoOtherId(id: string | null | undefined): boolean {
  return !!id && DEMO_IDS.has(id);
}

/** Mappe les vendeurs mock (`demo-vendeur-N`) vers un pair de messagerie démo (UUID). */
export function resolveDemoMessagingTarget(vendeurId: string | null | undefined): {
  thread: string;
} | null {
  if (!vendeurId || !vendeurId.startsWith("demo-vendeur-")) return null;
  const n = Number(vendeurId.replace(/\D/g, "")) || 1;
  const peers = [DEMO_OTHER.samba, DEMO_OTHER.coopSikasso, DEMO_OTHER.aminata] as const;
  const anns = [DEMO_ANNONCE.samba, DEMO_ANNONCE.coopSikasso, "none"] as const;
  const i = (Math.abs(n) - 1) % peers.length;
  return { thread: `${anns[i]}:${peers[i]}` };
}

export function isDemoThreadKey(key: string | null | undefined): boolean {
  if (!key) return false;
  const other = key.split(":")[1];
  return isDemoOtherId(other);
}

function msg(
  partial: Pick<DbMessage, "id" | "sender_id" | "recipient_id" | "contenu" | "created_at"> &
    Partial<DbMessage>,
): UiMessage {
  return {
    annonce_id: partial.annonce_id ?? null,
    type: partial.type ?? "text",
    audio_url: partial.audio_url ?? null,
    offer_amount: partial.offer_amount ?? null,
    lu: partial.lu ?? true,
    lu_at: partial.lu_at ?? partial.created_at,
    _status: "sent",
    ...partial,
  };
}

export type DemoAnnonceInfo = {
  id: string;
  titre: string;
  prix: number;
  photo: string | null;
  ville: string;
  quantite: string;
};

export function getDemoMeta(otherId: string): {
  otherName: string;
  annonce: DemoAnnonceInfo | null;
} | null {
  if (otherId === DEMO_OTHER.samba) {
    return {
      otherName: "Samba Diallo",
      annonce: {
        id: DEMO_ANNONCE.samba!,
        titre: "Sacs de Mil",
        prix: 185000,
        photo: null,
        ville: "Ségou",
        quantite: "50 sacs",
      },
    };
  }
  if (otherId === DEMO_OTHER.coopSikasso) {
    return {
      otherName: "Coopérative Sikasso",
      annonce: {
        id: DEMO_ANNONCE.coopSikasso!,
        titre: "Engrais NPK",
        prix: 45000,
        photo: null,
        ville: "Sikasso",
        quantite: "20 sacs",
      },
    };
  }
  if (otherId === DEMO_OTHER.aminata) {
    return {
      otherName: "Aminata Traoré",
      annonce: null,
    };
  }
  return null;
}

export function getDemoConversations(myId: string): Conversation[] {
  const now = Date.now();
  return [
    {
      key: `${DEMO_ANNONCE.samba}:${DEMO_OTHER.samba}`,
      annonceId: DEMO_ANNONCE.samba,
      otherUserId: DEMO_OTHER.samba,
      otherName: "Samba Diallo",
      otherPhotoUrl: null,
      unread: 2,
      annonceTitre: "Sacs de Mil",
      annonceQuantite: "50 sacs",
      annoncePhoto: null,
      annonceVendeurId: DEMO_OTHER.samba,
      lastMessage: msg({
        id: "demo-m1-last",
        sender_id: DEMO_OTHER.samba,
        recipient_id: myId,
        contenu: "audio:18",
        created_at: new Date(now - 12 * 60_000).toISOString(),
        annonce_id: DEMO_ANNONCE.samba,
        type: "audio",
        lu: false,
      }),
    },
    {
      key: `${DEMO_ANNONCE.coopSikasso}:${DEMO_OTHER.coopSikasso}`,
      annonceId: DEMO_ANNONCE.coopSikasso,
      otherUserId: DEMO_OTHER.coopSikasso,
      otherName: "Coopérative Sikasso",
      otherPhotoUrl: null,
      unread: 0,
      annonceTitre: "Engrais NPK",
      annonceQuantite: "20 sacs",
      annoncePhoto: null,
      /** Je suis le vendeur → onglet Ventes */
      annonceVendeurId: myId,
      lastMessage: msg({
        id: "demo-f1-last",
        sender_id: myId,
        recipient_id: DEMO_OTHER.coopSikasso,
        contenu: "Livraison possible vers Bamako ?",
        created_at: new Date(now - 55 * 60_000).toISOString(),
        annonce_id: DEMO_ANNONCE.coopSikasso,
        lu: true,
        lu_at: new Date(now - 50 * 60_000).toISOString(),
      }),
    },
    {
      key: `none:${DEMO_OTHER.aminata}`,
      annonceId: null,
      otherUserId: DEMO_OTHER.aminata,
      otherName: "Aminata Traoré",
      otherPhotoUrl: null,
      unread: 1,
      annonceTitre: null,
      annoncePhoto: null,
      annonceVendeurId: null,
      lastMessage: msg({
        id: "demo-a1-last",
        sender_id: DEMO_OTHER.aminata,
        recipient_id: myId,
        contenu: "Bonjour, vous livrez aussi à Koulikoro ?",
        created_at: new Date(now - 3 * 3600_000).toISOString(),
        lu: false,
      }),
    },
  ];
}

export function getDemoMessages(otherId: string, myId: string): UiMessage[] {
  const now = Date.now();
  const meta = getDemoMeta(otherId);
  if (!meta) return [];

  if (otherId === DEMO_OTHER.samba) {
    const ann = DEMO_ANNONCE.samba;
    return [
      msg({
        id: "demo-m1",
        sender_id: myId,
        recipient_id: otherId,
        contenu: "Bonjour Samba, les sacs de mil sont-ils encore disponibles ?",
        created_at: new Date(now - 40 * 60_000).toISOString(),
        annonce_id: ann,
      }),
      msg({
        id: "demo-m2",
        sender_id: otherId,
        recipient_id: myId,
        contenu: "Bonjour ! Oui, j’ai encore 50 sacs à Ségou.",
        created_at: new Date(now - 35 * 60_000).toISOString(),
        annonce_id: ann,
      }),
      msg({
        id: "demo-m3",
        sender_id: myId,
        recipient_id: otherId,
        contenu: "Parfait. Le prix est-il négociable ?",
        created_at: new Date(now - 20 * 60_000).toISOString(),
        annonce_id: ann,
      }),
      msg({
        id: "demo-m4",
        sender_id: otherId,
        recipient_id: myId,
        contenu: "audio:18",
        created_at: new Date(now - 12 * 60_000).toISOString(),
        annonce_id: ann,
        type: "audio",
        lu: false,
      }),
    ];
  }

  if (otherId === DEMO_OTHER.coopSikasso) {
    const ann = DEMO_ANNONCE.coopSikasso;
    return [
      msg({
        id: "demo-f1",
        sender_id: otherId,
        recipient_id: myId,
        contenu: "Engrais NPK 15-15-15 en stock — qualité coopérative.",
        created_at: new Date(now - 2 * 3600_000).toISOString(),
        annonce_id: ann,
      }),
      msg({
        id: "demo-f2",
        sender_id: myId,
        recipient_id: otherId,
        contenu: "Livraison possible vers Bamako ?",
        created_at: new Date(now - 55 * 60_000).toISOString(),
        annonce_id: ann,
      }),
    ];
  }

  return [
    msg({
      id: "demo-a1",
      sender_id: otherId,
      recipient_id: myId,
      contenu: "Bonjour, vous livrez aussi à Koulikoro ?",
      created_at: new Date(now - 3 * 3600_000).toISOString(),
      lu: false,
    }),
  ];
}

/** Si la liste réelle est vide, injecte les conversations de démonstration. */
export function withDemoFallback(list: Conversation[], myId: string): Conversation[] {
  if (list.length > 0) return list;
  return getDemoConversations(myId);
}
